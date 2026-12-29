import React from 'react';
import {act,create,ReactTestRenderer} from 'react-test-renderer';
import NetInfo from '@react-native-community/netinfo';
import {useOfflineSignal} from '../src/useOfflineSignal';

test('only explicit disconnects report offline and the listener is removed',()=>{
  let read!:()=>boolean;
  let update!:(state:{isConnected:boolean|null})=>void;
  const unsubscribe=jest.fn();
  (NetInfo.addEventListener as jest.Mock).mockImplementationOnce(callback=>{
    update=callback;
    return unsubscribe;
  });
  function TestHost() {
    read=useOfflineSignal();
    return null;
  }
  let tree!:ReactTestRenderer;
  act(()=>{tree=create(<TestHost/>);});
  expect(read()).toBe(false);
  update({isConnected:false});
  expect(read()).toBe(true);
  update({isConnected:null});
  expect(read()).toBe(false);
  update({isConnected:true});
  expect(read()).toBe(false);
  act(()=>tree.unmount());
  expect(unsubscribe).toHaveBeenCalledTimes(1);
});
